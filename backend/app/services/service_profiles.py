from app.models import ServiceDefinition

SECURITY_SERVICE_NAMES = {
    "masvc",
    "mfemms",
    "mfetp",
    "mfevtp",
    "macmnsvc",
    "mfefire",
}

WINDOWS_DEFAULT_SERVICES = [
    ServiceDefinition(name="masvc", display_name="McAfee Agent Service", critical=True),
    ServiceDefinition(name="mfemms", display_name="McAfee Management Service", critical=True),
    ServiceDefinition(name="mfetp", display_name="McAfee Threat Prevention", critical=True),
    ServiceDefinition(name="mfevtp", display_name="Validation Trust Protection", critical=True),
    ServiceDefinition(name="macmnsvc", display_name="McAfee Common Services", critical=True),
    ServiceDefinition(name="mfefire", display_name="McAfee Firewall Core Service", critical=False),
]

LINUX_DEFAULT_SERVICES = [
    ServiceDefinition(name="nginx", display_name="Nginx", critical=False),
    ServiceDefinition(name="docker", display_name="Docker", critical=False),
]