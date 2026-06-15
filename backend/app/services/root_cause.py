from app.models import HealthStatus, LayerName, VmHealth


def infer_root_cause(vm_health: VmHealth) -> str:
    layers = {layer.layer: layer for layer in vm_health.layers}

    host = layers.get(LayerName.host)
    guest = layers.get(LayerName.guest)
    workload = layers.get(LayerName.workload)
    application = layers.get(LayerName.application)
    security = layers.get(LayerName.security)

    if host and host.status == HealthStatus.critical:
        return "Likely root cause: infrastructure/host-layer issue. VM is not in a running state."

    if security and security.status == HealthStatus.critical:
        signals = ", ".join(security.signals) if security.signals else "security services"
        return f"Likely root cause: security agent degradation. Unhealthy security services: {signals}."

    if guest and guest.status == HealthStatus.critical:
        return "Likely root cause: guest OS/service-control issue. VM is running but guest probe failed."

    if workload and workload.status == HealthStatus.critical:
        signals = ", ".join(workload.signals) if workload.signals else "critical workload services"
        return f"Likely root cause: workload/application service failure. Unhealthy workload services: {signals}."

    if application and application.status == HealthStatus.critical:
        return "Likely root cause: application-layer probe failure while lower layers appear available."

    if vm_health.overall_status == HealthStatus.warning:
        return "Likely root cause: partial degradation. Review workload/guest/security layer warnings."

    if vm_health.overall_status == HealthStatus.healthy:
        return "No active issue detected. All evaluated layers are healthy or within expected limits."

    return "Root cause is inconclusive with currently available signals."
