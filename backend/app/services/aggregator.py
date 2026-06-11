from app.models import HealthStatus, ServiceRuntimeStatus, VmHealth, VmPowerState


class HealthAggregator:
    def calculate_overall(self, power_state: VmPowerState, service_statuses: list) -> HealthStatus:
        if power_state != VmPowerState.running:
            return HealthStatus.critical if power_state != VmPowerState.unknown else HealthStatus.unknown

        any_critical_stopped = any(
            s.critical and s.status in {ServiceRuntimeStatus.stopped, ServiceRuntimeStatus.not_installed, ServiceRuntimeStatus.unknown}
            for s in service_statuses
        )
        if any_critical_stopped:
            return HealthStatus.critical

        any_noncritical_stopped = any(
            (not s.critical) and s.status in {ServiceRuntimeStatus.stopped, ServiceRuntimeStatus.unknown}
            for s in service_statuses
        )
        if any_noncritical_stopped:
            return HealthStatus.warning

        return HealthStatus.healthy
