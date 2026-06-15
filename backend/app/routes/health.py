from fastapi import APIRouter, HTTPException, Query

from app.models import ServiceHealth, VmHealth, VmPowerState
from app.services.azure_vm import AzureVmStateProvider, utc_now_iso
from app.services.resource_graph import AzureResourceGraphDiscoveryService
from app.services.guest_checks import GuestServiceChecker
from app.services.aggregator import HealthAggregator
from app.services.root_cause import infer_root_cause

router = APIRouter(prefix="/health", tags=["health"])

vm_state_provider = AzureVmStateProvider()
inventory_provider = AzureResourceGraphDiscoveryService()
guest_checker = GuestServiceChecker()
aggregator = HealthAggregator()


def build_vm_health(vm, include_services: bool = False) -> VmHealth:
    power_state, provisioning_state, source = vm_state_provider.get_vm_state(
        subscription_id=vm.subscription_id,
        resource_group=vm.resource_group,
        vm_name=vm.vm_name,
    )

    services: list[ServiceHealth] = []
    if include_services and power_state == VmPowerState.running:
        services = guest_checker.get_services(vm)

    layers = aggregator.build_layers(
        power_state=power_state,
        provisioning_state=provisioning_state,
        services=services,
    )
    overall = aggregator.calculate_overall(layers)

    vm_health = VmHealth(
        subscription_id=vm.subscription_id,
        vm_name=vm.vm_name,
        resource_group=vm.resource_group,
        os_type=vm.os_type,
        environment=vm.environment,
        location=vm.location,
        tags=vm.tags,
        power_state=power_state,
        provisioning_state=provisioning_state,
        overall_status=overall,
        layers=layers,
        services=services,
        checked_at=utc_now_iso(),
        source=source,
    )

    vm_health.root_cause = infer_root_cause(vm_health)
    return vm_health


@router.get("", response_model=list[VmHealth])
def list_health(
    subscription_ids: str = Query(..., description="Comma-separated subscription IDs"),
    include_services: bool = Query(False, description="Set true to include in-guest service checks"),
):
    selected_ids = [x.strip() for x in subscription_ids.split(",") if x.strip()]
    if not selected_ids:
        raise HTTPException(
            status_code=400,
            detail="At least one subscription_id is required",
        )

    discovered_vms = inventory_provider.discover_vms(selected_ids)
    return [build_vm_health(vm, include_services=include_services) for vm in discovered_vms]


@router.get(
    "/{subscription_id}/{resource_group}/{vm_name}/analysis",
    response_model=VmHealth,
)
def get_vm_analysis(subscription_id: str, resource_group: str, vm_name: str):
    discovered_vms = inventory_provider.discover_vms(
        [subscription_id],
        vm_name=vm_name,
        resource_group=resource_group,
    )

    if not discovered_vms:
        raise HTTPException(status_code=404, detail="VM not found")

    return build_vm_health(discovered_vms[0], include_services=True)


@router.get(
    "/{subscription_id}/{resource_group}/{vm_name}/services",
    response_model=list[ServiceHealth],
)
def get_vm_services(subscription_id: str, resource_group: str, vm_name: str):
    discovered_vms = inventory_provider.discover_vms(
        [subscription_id],
        vm_name=vm_name,
        resource_group=resource_group,
    )

    if not discovered_vms:
        raise HTTPException(status_code=404, detail="VM not found")

    vm = discovered_vms[0]
    return guest_checker.get_services(vm)