from datetime import datetime, timezone
from typing import Tuple

from app.config import settings
from app.models import VmDefinition, VmPowerState


class AzureVmStateProvider:
    """
    MVP behavior:
    - If USE_MOCK_AZURE=true, return deterministic mock states.
    - If USE_MOCK_AZURE=false, try Azure SDK Instance View.
    """

    def get_vm_state(self, vm: VmDefinition) -> Tuple[VmPowerState, str | None, str]:
        if settings.USE_MOCK_AZURE:
            return self._mock_state(vm)
        return self._azure_state(vm)

    def _mock_state(self, vm: VmDefinition) -> Tuple[VmPowerState, str | None, str]:
        name = vm.vm_name.lower()
        if "app" in name:
            return VmPowerState.running, "succeeded", "mock-instance-view"
        if "api" in name:
            return VmPowerState.running, "succeeded", "mock-instance-view"
        return VmPowerState.unknown, None, "mock-instance-view"

    def _azure_state(self, vm: VmDefinition) -> Tuple[VmPowerState, str | None, str]:
        try:
            from azure.identity import DefaultAzureCredential
            from azure.mgmt.compute import ComputeManagementClient

            credential = DefaultAzureCredential()
            client = ComputeManagementClient(credential, vm.subscription_id)
            instance = client.virtual_machines.instance_view(vm.resource_group, vm.vm_name)

            provisioning_state = None
            power_state = VmPowerState.unknown

            for status in instance.statuses or []:
                code = (status.code or "").lower()
                if code.startswith("provisioningstate/"):
                    provisioning_state = code.split("/", 1)[1]
                if code.startswith("powerstate/"):
                    raw = code.split("/", 1)[1]
                    if raw in {"running", "stopped", "deallocated"}:
                        power_state = VmPowerState(raw)
                    else:
                        power_state = VmPowerState.unknown

            return power_state, provisioning_state, "azure-instance-view"
        except Exception:
            return VmPowerState.unknown, None, "azure-instance-view-error"


def utc_now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()
