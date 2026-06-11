from enum import Enum
from typing import List, Optional
from pydantic import BaseModel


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


class ServiceDefinition(BaseModel):
    name: str
    display_name: Optional[str] = None
    critical: bool = True


class VmDefinition(BaseModel):
    subscription_id: str
    resource_group: str
    vm_name: str
    os_type: str
    environment: str
    services: List[ServiceDefinition]


class ServiceHealth(BaseModel):
    service_name: str
    display_name: Optional[str] = None
    critical: bool
    status: ServiceRuntimeStatus
    start_type: Optional[str] = None
    details: Optional[str] = None


class VmHealth(BaseModel):
    vm_name: str
    resource_group: str
    os_type: str
    environment: str
    power_state: VmPowerState
    provisioning_state: Optional[str] = None
    overall_status: HealthStatus
    services: List[ServiceHealth] = []
    checked_at: str
    source: str
