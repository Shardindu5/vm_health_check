from enum import Enum
from typing import Dict, List, Optional
from pydantic import BaseModel, Field


class VmPowerState(str, Enum):
    running = "running"
    stopped = "stopped"
    deallocated = "deallocated"
    unknown = "unknown"


class HealthStatus(str, Enum):
    healthy = "HEALTHY"
    warning = "WARNING"
    critical = "CRITICAL"
    unknown = "UNKNOWN"


class ServiceRuntimeStatus(str, Enum):
    running = "Running"
    stopped = "Stopped"
    disabled = "Disabled"
    not_installed = "NotInstalled"
    unknown = "Unknown"


class LayerName(str, Enum):
    host = "host"
    guest = "guest"
    workload = "workload"
    application = "application"
    security = "security"


class ServiceDefinition(BaseModel):
    name: str
    display_name: Optional[str] = None
    critical: bool = True


class SubscriptionInfo(BaseModel):
    subscription_id: str
    display_name: str
    state: Optional[str] = None


class DynamicVmDefinition(BaseModel):
    subscription_id: str
    resource_group: str
    vm_name: str
    os_type: str
    environment: str = "unknown"
    location: Optional[str] = None
    tags: Dict[str, str] = Field(default_factory=dict)
    services: List[ServiceDefinition] = Field(default_factory=list)


class ServiceHealth(BaseModel):
    service_name: str
    display_name: Optional[str] = None
    critical: bool
    status: ServiceRuntimeStatus
    start_type: Optional[str] = None
    details: Optional[str] = None


class LayerHealth(BaseModel):
    layer: LayerName
    status: HealthStatus
    summary: str
    signals: List[str] = Field(default_factory=list)


class VmHealth(BaseModel):
    subscription_id: str
    vm_name: str
    resource_group: str
    os_type: str
    environment: str
    location: Optional[str] = None
    tags: Dict[str, str] = Field(default_factory=dict)
    power_state: VmPowerState
    provisioning_state: Optional[str] = None
    overall_status: HealthStatus
    layers: List[LayerHealth] = Field(default_factory=list)
    services: List[ServiceHealth] = Field(default_factory=list)
    root_cause: Optional[str] = None
    checked_at: str
    source: str