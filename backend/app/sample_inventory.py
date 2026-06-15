from app.models import VmDefinition, ServiceDefinition


VM_INVENTORY = [
    VmDefinition(
        subscription_id="00000000-0000-0000-0000-000000000000",
        resource_group="rg-prod-app",
        vm_name="vm-app-01",
        os_type="windows",
        environment="prod",
        services=[
            ServiceDefinition(name="W3SVC", display_name="IIS Web Service", critical=True),
            ServiceDefinition(name="Spooler", display_name="Print Spooler", critical=False),
            ServiceDefinition(name="MSSQLSERVER", display_name="SQL Server", critical=True),
        ],
    ),
    VmDefinition(
        subscription_id="00000000-0000-0000-0000-000000000000",
        resource_group="rg-prod-api",
        vm_name="vm-api-01",
        os_type="linux",
        environment="prod",
        services=[
            ServiceDefinition(name="nginx", display_name="Nginx", critical=True),
            ServiceDefinition(name="docker", display_name="Docker", critical=True),
        ],
    ),
    VmDefinition(
        subscription_id="00000000-0000-0000-0000-000000000000",
        resource_group="rg-dev-app",
        vm_name="vm-app-02",
        os_type="windows",
        environment="dev",
        services=[
            ServiceDefinition(name="W3SVC", display_name="IIS Web Service", critical=True),
            ServiceDefinition(name="Spooler", display_name="Print Spooler", critical=True),
            ServiceDefinition(name="MSSQLSERVER", display_name="SQL Server", critical=True),            
            ServiceDefinition(name="masvc", display_name="McAfee Agent Service", critical=True),
            ServiceDefinition(name="mfemms", display_name="McAfee Management Service", critical=True),
            ServiceDefinition(name="mfetp", display_name="McAfee Threat Prevention", critical=True),
            ServiceDefinition(name="mfefire", display_name="McAfee Firewall Core Service", critical=False),
            ServiceDefinition(name="mfevtp", display_name="McAfee Validation Trust Protection", critical=True),
        ],
    ),
]
