import json
from typing import List

from azure.identity import DefaultAzureCredential
from azure.mgmt.compute import ComputeManagementClient
from azure.mgmt.compute.models import RunCommandInput

from app.models import ServiceHealth, ServiceRuntimeStatus


class GuestServiceChecker:
    """
    Real guest service checker using Azure Run Command.
    Works when:
    - USE_MOCK_AZURE=false
    - VM is running
    - VM Agent is healthy
    - caller has sufficient RBAC to run commands on the VM
    """

    def __init__(self):
        self.credential = DefaultAzureCredential()

    def get_services(self, vm) -> List[ServiceHealth]:
        try:
            if str(vm.os_type).lower() == "windows":
                return self._run_windows_service_check(vm)

            if str(vm.os_type).lower() == "linux":
                return self._run_linux_service_check(vm)

            return self._unknown_services(vm, "Unsupported OS type")
        except Exception as ex:
            return self._unknown_services(vm, f"Run Command error: {ex}")

    def _run_windows_service_check(self, vm) -> List[ServiceHealth]:
        client = ComputeManagementClient(self.credential, vm.subscription_id)

        service_names = [svc.name for svc in vm.services]
        service_array_ps = ",".join([f"'{name}'" for name in service_names])

        script_lines = [
            f"$services = @({service_array_ps})",
            "$result = @()",
            "foreach ($svc in $services) {",
            "  $service = Get-Service -Name $svc -ErrorAction SilentlyContinue",
            "  if ($null -eq $service) {",
            "    $result += [PSCustomObject]@{",
            "      serviceName = $svc",
            "      status = 'NotInstalled'",
            "      startType = $null",
            "      details = 'Service not found'",
            "    }",
            "  }",
            "  else {",
            "    $cim = Get-CimInstance Win32_Service -Filter \"Name='$svc'\" -ErrorAction SilentlyContinue",
            "    $startMode = $null",
            "    if ($null -ne $cim) { $startMode = $cim.StartMode }",
            "    $result += [PSCustomObject]@{",
            "      serviceName = $service.Name",
            "      status = $service.Status.ToString()",
            "      startType = $startMode",
            "      details = 'Run Command check'",
            "    }",
            "  }",
            "}",
            "Write-Output '__COPILOT_JSON_BEGIN__'",
            "$result | ConvertTo-Json -Compress -Depth 4",
            "Write-Output '__COPILOT_JSON_END__'",
        ]

        poller = client.virtual_machines.begin_run_command(
            vm.resource_group,
            vm.vm_name,
            RunCommandInput(
                command_id="RunPowerShellScript",
                script=script_lines,
            ),
        )
        result = poller.result()

        stdout = self._extract_stdout(result)
        payload = self._extract_json_block(stdout)
        parsed = json.loads(payload) if payload else []

        if isinstance(parsed, dict):
            parsed = [parsed]

        return self._to_service_health(vm, parsed)

    def _run_linux_service_check(self, vm) -> List[ServiceHealth]:
        client = ComputeManagementClient(self.credential, vm.subscription_id)

        service_names = [svc.name for svc in vm.services]
        svc_list = " ".join(service_names)

        script_lines = [
            f"services=({svc_list})",
            "echo '__COPILOT_JSON_BEGIN__'",
            "printf '['",
            "first=true",
            "for svc in \"${services[@]}\"; do",
            "  status=$(systemctl is-active \"$svc\" 2>/dev/null || echo \"NotInstalled\")",
            "  enabled=$(systemctl is-enabled \"$svc\" 2>/dev/null || echo \"Unknown\")",
            "  if [ \"$first\" = true ]; then",
            "    first=false",
            "  else",
            "    printf ','",
            "  fi",
            "  printf '{\"serviceName\":\"%s\",\"status\":\"%s\",\"startType\":\"%s\",\"details\":\"Run Command check\"}' \"$svc\" \"$status\" \"$enabled\"",
            "done",
            "printf ']'",
            "echo",
            "echo '__COPILOT_JSON_END__'",
        ]

        poller = client.virtual_machines.begin_run_command(
            vm.resource_group,
            vm.vm_name,
            RunCommandInput(
                command_id="RunShellScript",
                script=script_lines,
            ),
        )
        result = poller.result()

        stdout = self._extract_stdout(result)
        payload = self._extract_json_block(stdout)
        parsed = json.loads(payload) if payload else []

        if isinstance(parsed, dict):
            parsed = [parsed]

        return self._to_service_health(vm, parsed)

    def _extract_stdout(self, run_command_result) -> str:
        messages = []
        for item in getattr(run_command_result, "value", []) or []:
            code = (getattr(item, "code", "") or "").lower()
            if "stdout" in code:
                messages.append(getattr(item, "message", "") or "")
        return "\n".join(messages)

    def _extract_json_block(self, stdout: str) -> str:
        start_marker = "__COPILOT_JSON_BEGIN__"
        end_marker = "__COPILOT_JSON_END__"

        if start_marker in stdout and end_marker in stdout:
            start = stdout.index(start_marker) + len(start_marker)
            end = stdout.index(end_marker)
            return stdout[start:end].strip()

        return stdout.strip()

    def _to_service_health(self, vm, parsed_items: list[dict]) -> List[ServiceHealth]:
        service_map = {svc.name.lower(): svc for svc in vm.services}
        results: List[ServiceHealth] = []

        # Add parsed services
        for item in parsed_items:
            name = str(item.get("serviceName", "")).strip()
            status_raw = str(item.get("status", "Unknown")).strip()
            start_type = item.get("startType")
            details = item.get("details")

            svc_def = service_map.get(name.lower())
            display_name = svc_def.display_name if svc_def else name
            critical = svc_def.critical if svc_def else True

            results.append(
                ServiceHealth(
                    service_name=name,
                    display_name=display_name,
                    critical=critical,
                    status=self._map_status(status_raw),
                    start_type=start_type,
                    details=details,
                )
            )

        # Add any missing services from the profile as Unknown
        existing = {r.service_name.lower() for r in results}
        for svc in vm.services:
            if svc.name.lower() not in existing:
                results.append(
                    ServiceHealth(
                        service_name=svc.name,
                        display_name=svc.display_name,
                        critical=svc.critical,
                        status=ServiceRuntimeStatus.unknown,
                        start_type=None,
                        details="No result returned from Run Command",
                    )
                )

        return results

    def _unknown_services(self, vm, message: str) -> List[ServiceHealth]:
        return [
            ServiceHealth(
                service_name=svc.name,
                display_name=svc.display_name,
                critical=svc.critical,
                status=ServiceRuntimeStatus.unknown,
                start_type=None,
                details=message,
            )
            for svc in vm.services
        ]

    def _map_status(self, value: str) -> ServiceRuntimeStatus:
        normalized = value.strip().lower()

        if normalized in {"running", "active"}:
            return ServiceRuntimeStatus.running
        if normalized in {"stopped", "inactive"}:
            return ServiceRuntimeStatus.stopped
        if normalized == "disabled":
            return ServiceRuntimeStatus.disabled
        if normalized in {"notinstalled", "not-installed", "not_found", "not-found"}:
            return ServiceRuntimeStatus.not_installed

        return ServiceRuntimeStatus.unknown