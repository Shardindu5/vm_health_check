from typing import Any, Dict, List, Optional

from azure.identity import DefaultAzureCredential
from azure.mgmt.resourcegraph import ResourceGraphClient
from azure.mgmt.resourcegraph.models import QueryRequest

from app.models import DynamicVmDefinition
from app.services.service_profiles import WINDOWS_DEFAULT_SERVICES, LINUX_DEFAULT_SERVICES


class AzureResourceGraphDiscoveryService:
    def __init__(self):
        self.credential = DefaultAzureCredential()
        self.client = ResourceGraphClient(self.credential)

    def discover_vms(
        self,
        subscription_ids: List[str],
        vm_name: Optional[str] = None,
        resource_group: Optional[str] = None,
    ) -> List[DynamicVmDefinition]:
        if not subscription_ids:
            return []

        query = self._build_query(vm_name=vm_name, resource_group=resource_group)

        response = self.client.resources(
            QueryRequest(
                subscriptions=subscription_ids,
                query=query,
            )
        )

        rows = self._normalize_rows(response.data)
        vms: List[DynamicVmDefinition] = []

        for row in rows:
            subscription_id = str(row.get("subscriptionId") or "")
            rg = str(row.get("resourceGroup") or "unknown-rg")
            name = str(row.get("name") or "")
            location = row.get("location")
            os_type = str(row.get("osType") or "unknown").lower()

            tags = row.get("tags") or {}
            if not isinstance(tags, dict):
                tags = {}

            env = (
                tags.get("environment")
                or tags.get("Environment")
                or tags.get("env")
                or "unknown"
            )

            services = WINDOWS_DEFAULT_SERVICES if os_type == "windows" else LINUX_DEFAULT_SERVICES

            vms.append(
                DynamicVmDefinition(
                    subscription_id=subscription_id,
                    resource_group=rg,
                    vm_name=name,
                    os_type=os_type,
                    environment=env,
                    location=location,
                    tags=tags,
                    services=services,
                )
            )

        return vms

    def _build_query(self, vm_name: Optional[str], resource_group: Optional[str]) -> str:
        clauses = [
            "Resources",
            "| where type =~ 'microsoft.compute/virtualmachines'",
        ]

        if resource_group:
            rg = resource_group.replace("'", "''")
            clauses.append(f"| where resourceGroup =~ '{rg}'")

        if vm_name:
            name = vm_name.replace("'", "''")
            clauses.append(f"| where name =~ '{name}'")

        clauses.append(
            "| project id, name, resourceGroup, subscriptionId, location, tags, "
            "osType=tostring(properties.storageProfile.osDisk.osType)"
        )

        return "\n".join(clauses)

    def _normalize_rows(self, data: Any) -> List[Dict[str, Any]]:
        # Most common case: list[dict]
        if isinstance(data, list):
            return [x for x in data if isinstance(x, dict)]

        # Table format: {"columns":[{"name":...}], "rows":[[...], [...]]}
        if isinstance(data, dict) and "columns" in data and "rows" in data:
            columns = [c.get("name") for c in data.get("columns", [])]
            result = []
            for row in data.get("rows", []):
                result.append(dict(zip(columns, row)))
            return result

        # Single-object fallback
        if isinstance(data, dict):
            return [data]

        return []