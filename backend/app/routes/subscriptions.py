from fastapi import APIRouter

from app.models import SubscriptionInfo
from app.services.subscriptions import AzureSubscriptionProvider

router = APIRouter(prefix="/subscriptions", tags=["subscriptions"])

subscription_provider = AzureSubscriptionProvider()


@router.get("", response_model=list[SubscriptionInfo])
def list_subscriptions():
    return subscription_provider.list_subscriptions()
