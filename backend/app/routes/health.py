from fastapi import APIRouter, HTTPException

from app.models import VmHealth, VmDefinition, VmPowerState
from app.sample_inventory import VM_INVENTORY
from app.services.azure_vm import AzureVmStateProvider, utc_now_iso
from app.services.guest_checks import GuestServiceChecker
from app.services.aggregator import HealthAggregator

router = APIRouter(prefix="/health", tags=["health"])

vm_state_provider = AzureVmStateProvider()
guest_checker = GuestServiceChecker()
aggregator = HealthAggregator()


def build_vm_health(vm: VmDefinition) -> VmHealth:
    power_state, provisioning_state, source = vm_state_provider.get_vm_state(vm)
    services = []
    if power_state == VmPowerState.running:
        services = guest_checker.get_services(vm)

    overall = aggregator.calculate_overall(power_state, services)

    return VmHealth(
        vm_name=vm.vm_name,
        resource_group=vm.resource_group,
        os_type=vm.os_type,
        environment=vm.environment,
        power_state=power_state,
        provisioning_state=provisioning_state,
        overall_status=overall,
        services=services,
        checked_at=utc_now_iso(),
        source=source,
    )


@router.get("", response_model=list[VmHealth])
def list_health() -> list[VmHealth]:
    return [build_vm_health(vm) for vm in VM_INVENTORY]


@router.get("/{vm_name}", response_model=VmHealth)
def get_vm_health(vm_name: str) -> VmHealth:
    vm = next((v for v in VM_INVENTORY if v.vm_name.lower() == vm_name.lower()), None)
    if not vm:
        raise HTTPException(status_code=404, detail=f"VM '{vm_name}' not found")
    return build_vm_health(vm)


@router.post("/{vm_name}/check", response_model=VmHealth)
def manual_check(vm_name: str) -> VmHealth:
    vm = next((v for v in VM_INVENTORY if v.vm_name.lower() == vm_name.lower()), None)
    if not vm:
        raise HTTPException(status_code=404, detail=f"VM '{vm_name}' not found")
    return build_vm_health(vm)
