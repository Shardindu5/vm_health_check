from typing import List

from app.models import (
    HealthStatus,
    LayerHealth,
    LayerName,
    ServiceHealth,
    ServiceRuntimeStatus,
    VmPowerState,
)
from app.services.service_profiles import SECURITY_SERVICE_NAMES


class HealthAggregator:
    def build_layers(
        self,
        power_state: VmPowerState,
        provisioning_state: str | None,
        services: List[ServiceHealth],
    ) -> List[LayerHealth]:
        layers: List[LayerHealth] = []

        # Host layer
        if power_state == VmPowerState.running:
            layers.append(
                LayerHealth(
                    layer=LayerName.host,
                    status=HealthStatus.healthy,
                    summary="VM is running at the host layer.",
                    signals=[f"PowerState={power_state}", f"Provisioning={provisioning_state or 'unknown'}"],
                )
            )
        elif power_state in {VmPowerState.stopped, VmPowerState.deallocated}:
            layers.append(
                LayerHealth(
                    layer=LayerName.host,
                    status=HealthStatus.critical,
                    summary="VM is not running at the host layer.",
                    signals=[f"PowerState={power_state}", f"Provisioning={provisioning_state or 'unknown'}"],
                )
            )
        else:
            layers.append(
                LayerHealth(
                    layer=LayerName.host,
                    status=HealthStatus.unknown,
                    summary="Unable to determine VM host/runtime state.",
                    signals=[f"PowerState={power_state}", f"Provisioning={provisioning_state or 'unknown'}"],
                )
            )

        layers.append(self._guest_layer(services))
        layers.append(self._workload_layer(services))
        layers.append(self._application_layer())
        layers.append(self._security_layer(services))

        return layers

    def calculate_overall(self, layers: List[LayerHealth]) -> HealthStatus:
        statuses = [layer.status for layer in layers]

        if HealthStatus.critical in statuses:
            return HealthStatus.critical
        if HealthStatus.warning in statuses:
            return HealthStatus.warning
        if HealthStatus.healthy in statuses and all(
            s in {HealthStatus.healthy, HealthStatus.unknown} for s in statuses
        ):
            return HealthStatus.healthy

        return HealthStatus.unknown

    def _guest_layer(self, services: List[ServiceHealth]) -> LayerHealth:
        if not services:
            return LayerHealth(
                layer=LayerName.guest,
                status=HealthStatus.unknown,
                summary="Guest layer not assessed in this call.",
                signals=["No in-guest service probe executed"],
            )

        if all(s.status == ServiceRuntimeStatus.unknown for s in services):
            return LayerHealth(
                layer=LayerName.guest,
                status=HealthStatus.critical,
                summary="Guest service probe failed or returned no usable data.",
                signals=["All returned guest service states are Unknown"],
            )

        if any(s.status == ServiceRuntimeStatus.unknown for s in services):
            return LayerHealth(
                layer=LayerName.guest,
                status=HealthStatus.warning,
                summary="Guest service probe returned partial data.",
                signals=["One or more guest service states are Unknown"],
            )

        return LayerHealth(
            layer=LayerName.guest,
            status=HealthStatus.healthy,
            summary="Guest layer responded successfully.",
            signals=["At least one guest service state was evaluated"],
        )

    def _workload_layer(self, services: List[ServiceHealth]) -> LayerHealth:
        workload_services = [s for s in services if s.service_name.lower() not in SECURITY_SERVICE_NAMES]

        if not workload_services:
            return LayerHealth(
                layer=LayerName.workload,
                status=HealthStatus.unknown,
                summary="No workload services were evaluated in this call.",
                signals=[],
            )

        critical_down = [
            s.service_name
            for s in workload_services
            if s.critical and s.status in {
                ServiceRuntimeStatus.stopped,
                ServiceRuntimeStatus.not_installed,
                ServiceRuntimeStatus.unknown,
            }
        ]
        noncritical_down = [
            s.service_name
            for s in workload_services
            if (not s.critical) and s.status in {
                ServiceRuntimeStatus.stopped,
                ServiceRuntimeStatus.unknown,
            }
        ]

        if critical_down:
            return LayerHealth(
                layer=LayerName.workload,
                status=HealthStatus.critical,
                summary="One or more critical workload services are unhealthy.",
                signals=critical_down,
            )

        if noncritical_down:
            return LayerHealth(
                layer=LayerName.workload,
                status=HealthStatus.warning,
                summary="One or more non-critical workload services are unhealthy.",
                signals=noncritical_down,
            )

        return LayerHealth(
            layer=LayerName.workload,
            status=HealthStatus.healthy,
            summary="All evaluated workload services are healthy.",
            signals=[],
        )

    def _application_layer(self) -> LayerHealth:
        return LayerHealth(
            layer=LayerName.application,
            status=HealthStatus.unknown,
            summary="Application probes are not yet implemented.",
            signals=["No synthetic application probe configured"],
        )

    def _security_layer(self, services: List[ServiceHealth]) -> LayerHealth:
        security_services = [s for s in services if s.service_name.lower() in SECURITY_SERVICE_NAMES]

        if not security_services:
            return LayerHealth(
                layer=LayerName.security,
                status=HealthStatus.unknown,
                summary="No security-agent services were evaluated in this call.",
                signals=[],
            )

        security_down = [
            s.service_name
            for s in security_services
            if s.status in {
                ServiceRuntimeStatus.stopped,
                ServiceRuntimeStatus.not_installed,
                ServiceRuntimeStatus.unknown,
            }
        ]

        if security_down:
            return LayerHealth(
                layer=LayerName.security,
                status=HealthStatus.critical,
                summary="Security-agent services are degraded or unavailable.",
                signals=security_down,
            )

        return LayerHealth(
            layer=LayerName.security,
            status=HealthStatus.healthy,
            summary="All evaluated security-agent services are healthy.",
            signals=[],
        )