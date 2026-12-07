from django.contrib import admin

from .models import BrewSession, Infusion, Tea


@admin.register(Tea)
class TeaAdmin(admin.ModelAdmin):
    list_display = ("name", "kind", "origin", "owner", "archived")
    list_filter = ("kind", "archived")
    search_fields = ("name", "origin", "vendor")


class InfusionInline(admin.TabularInline):
    model = Infusion
    extra = 0


@admin.register(BrewSession)
class BrewSessionAdmin(admin.ModelAdmin):
    list_display = ("tea", "brewed_at", "method", "water_temp_c", "rating", "owner")
    list_filter = ("method", "vessel")
    inlines = [InfusionInline]
