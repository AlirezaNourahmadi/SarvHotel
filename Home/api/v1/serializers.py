from rest_framework import serializers


class DashboardData(serializers.Serializer):
    week = serializers.ListField()
    staff_activity = serializers.ListField()
    room_metrics = serializers.DictField()
    period_days = serializers.IntegerField()
    arrivals = serializers.IntegerField()
    departures = serializers.IntegerField()
    overdue = serializers.IntegerField()
    approvals = serializers.IntegerField()
    staff = serializers.ListField()
    suppliers = serializers.ListField()


class RecordDetail(serializers.Serializer):
    id = serializers.IntegerField()
    label = serializers.CharField()
    detail = serializers.CharField()
