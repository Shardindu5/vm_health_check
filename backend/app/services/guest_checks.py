from app.models import ServiceHealth, ServiceRuntimeStatus, VmDefinition


class GuestServiceChecker:
    """
    MVP placeholder.

    Current behavior:
    - Returns mock service states so frontend/backend are fully usable.

    Extension path:
    - Replace with an agent callback
    - OR invoke Azure Run Command
    - OR query a local collector/Log Analytics
    """

    def get_services(self, vm: VmDefinition) -> list[ServiceHealth]:
        name = vm.vm_name.lower()
        results: list[ServiceHealth] = []

        for svc in vm.services:
            if "app" in name and svc.name == "Spooler":
                status = ServiceRuntimeStatus.stopped
            elif "api" in name and svc.name == "docker":
                status = ServiceRuntimeStatus.running
            else:
                status = ServiceRuntimeStatus.running

            results.append(
                ServiceHealth(
                    service_name=svc.name,
                    display_name=svc.display_name,
                    critical=svc.critical,
                    status=status,
                    start_type="Automatic" if status != ServiceRuntimeStatus.disabled else "Disabled",
                    details="Mock guest check result",
                )
            )

        return results
