from azure.identity import DefaultAzureCredential
from azure.mgmt.compute import ComputeManagementClient

from app.models import DynamicVmDefinition
from app.services.service_profiles import (
    WINDOWS_DEFAULT_SERVICES,
    LINUX_DEFAULT_SERVICES,
)


class AzureVmDiscoveryService:
    def __init__(self):
        self.credential = DefaultAzureCredential()

    def discover_vms(self, subscription_ids: list[str]) -> list[DynamicVmDefinition]:
        all_vms: list[DynamicVmDefinition] = []

        for subscription_id in subscription_ids:
            try:
                print(f"[DISCOVERY] Fetching VMs for subscription: {subscription_id}")
                client = ComputeManagementClient(self.credential, subscription_id)

                for vm in client.virtual_machines.list_all():
                    vm_id = vm.id or ""
                    resource_group = self._extract_resource_group(vm_id)

                    os_type = "unknown"
                    if (
                        vm.storage_profile
                        and vm.storage_profile.os_disk
                        and vm.storage_profile.os_disk.os_type
                    ):
                        os_type = str(vm.storage_profile.os_disk.os_type).lower()

                    services = (
                        WINDOWS_DEFAULT_SERVICES
                        if os_type == "windows"
                        else LINUX_DEFAULT_SERVICES
                    )

                    all_vms.append(
                        DynamicVmDefinition(
                            subscription_id=subscription_id,
                            resource_group=resource_group,
                            vm_name=vm.name,
                            os_type=os_type,
                            environment="unknown",
                            services=services,
                        )
                    )

                print(
                    f"[DISCOVERY] Done for subscription {subscription_id}. "
                    f"Current discovered count = {len(all_vms)}"
                )

            except Exception as ex:
                print(f"[DISCOVERY ERROR] Subscription {subscription_id}: {ex}")

        return all_vms

    @staticmethod
    def _extract_resource_group(resource_id: str) -> str:
        parts = resource_id.split("/")
        try:
            rg_index = parts.index("resourceGroups") + 1
            return parts[rg_index]
        except ValueError:
            return "unknown-rg"