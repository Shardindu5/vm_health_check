from azure.identity import DefaultAzureCredential
from azure.mgmt.subscription import SubscriptionClient

from app.models import SubscriptionInfo


class AzureSubscriptionProvider:
    def __init__(self):
        self.credential = DefaultAzureCredential()

    def list_subscriptions(self) -> list[SubscriptionInfo]:
        client = SubscriptionClient(self.credential)
        results: list[SubscriptionInfo] = []

        for sub in client.subscriptions.list():
            results.append(
                SubscriptionInfo(
                    subscription_id=sub.subscription_id,
                    display_name=sub.display_name,
                    state=str(sub.state) if sub.state else None,
                )
            )

        return results
