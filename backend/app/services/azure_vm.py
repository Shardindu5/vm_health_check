from datetime import datetime, timezone
from typing import Tuple

from azure.identity import DefaultAzureCredential
from azure.mgmt.compute import ComputeManagementClient

from app.config import settings
from app.models import VmPowerState


class AzureVmStateProvider:
    def __init__(self):
        self.credential = DefaultAzureCredential()

    def get_vm_state(
        self,
        subscription_id: str,
        resource_group: str,
        vm_name: str,
    ) -> Tuple[VmPowerState, str | None, str]:
        if settings.USE_MOCK_AZURE:
            return VmPowerState.running, "succeeded", "mock-instance-view"

        try:
            client = ComputeManagementClient(self.credential, subscription_id)
            instance = client.virtual_machines.instance_view(
                resource_group_name=resource_group,
                vm_name=vm_name,
            )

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

            return power_state, provisioning_state, "azure-instance-view"

        except Exception as ex:
            return VmPowerState.unknown, str(ex), "azure-instance-view-error"


def utc_now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()