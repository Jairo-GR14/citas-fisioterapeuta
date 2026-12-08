
from django.contrib import admin
from django.urls import include, path
from django.views.generic import RedirectView
from administracion.dashboard_api import dashboard
from notificaciones import api_views as notifications_api
from calificaciones import api_views as ratings_api
from reportes import api_views as reports_api
from reportes.detail_api import detalle as report_detail


urlpatterns = [
    path("api/v1/dashboard/", dashboard, name="api-dashboard"),
    path("api/v1/notificaciones/", notifications_api.lista, name="api-notificaciones"),
    path("api/v1/notificaciones/leer-todas/", notifications_api.leer_todas, name="api-notificaciones-leer-todas"),
    path("api/v1/notificaciones/<int:notificacion_id>/leer/", notifications_api.leer, name="api-notificacion-leer"),
    path("api/v1/calificaciones/me/", ratings_api.propias, name="api-calificaciones-propias"),
    path("api/v1/citas/<int:cita_id>/calificacion/", ratings_api.registrar, name="api-calificar-cita"),
    path("api/v1/reportes/resumen/", reports_api.resumen, name="api-reportes-resumen"),
    path("api/v1/reportes/detalle/<str:kind>/", report_detail, name="api-reportes-detalle"),
    # API JSON Juan: autenticacion, usuarios y permisos.
    path("api/v1/", include("usuarios.api_urls")),

    # API JSON Salazar: pacientes, fisioterapeutas, horarios y citas.
    path("api/v1/pacientes/", include("pacientes.api_urls")),
    path("api/v1/fisioterapeutas/", include("fisioterapeutas.api_urls")),
    path("api/v1/citas/", include("citas.api_urls")),

    # API JSON Salazar: consultas clinicas y valoraciones.
    path("api/v1/consultas/", include("consultas.api_urls")),

    # API JSON Juan: servicios y precios.
    path("api/v1/servicios/", include("precios.api_urls")),

    # API JSON Juan: recetas e indicaciones.
    path("api/v1/recetas/", include("recetas.api_urls")),

    # API JSON Kevin: tratamientos y progreso.
    path("api/v1/", include("tratamientos.api_urls")),
    path("api/v1/", include("progreso.api_urls")),

    # =====================================================
    # PÁGINA PRINCIPAL
    # =====================================================
    # Redirige al login si no hay sesión activa.
    # Si el usuario ya inició sesión, lo dirige
    # a su dashboard correspondiente.
    path(
        "",
        RedirectView.as_view(
            pattern_name="usuarios:redireccion_por_rol",
            permanent=False,
        ),
        name="inicio",
    ),

    # =====================================================
    # PANEL DE ADMINISTRACIÓN DE DJANGO
    # =====================================================
    path(
        "admin/",
        admin.site.urls,
    ),

    # =====================================================
    # USUARIOS Y AUTENTICACIÓN - JAIRO
    # =====================================================
    path(
        "usuarios/",
        include("usuarios.urls"),
    ),

    # =====================================================
    # ADMINISTRACIÓN - JAIRO
    # =====================================================
    path(
        "administracion/",
        include("administracion.urls"),
    ),

    # =====================================================
    # PACIENTES - JUAN
    # =====================================================
    path(
        "pacientes/",
        include("pacientes.urls"),
    ),

    # =====================================================
    # FISIOTERAPEUTAS Y HORARIOS - JUAN
    # =====================================================
    path(
        "fisioterapeutas/",
        include("fisioterapeutas.urls"),
    ),

    # =====================================================
    # SERVICIOS Y PRECIOS - JUAN
    # =====================================================
    path(
        "precios/",
        include("precios.urls"),
    ),

    # =====================================================
    # CITAS - KEVIN
    # =====================================================
    path(
        "citas/",
        include("citas.urls"),
    ),

    # =====================================================
    # NOTIFICACIONES - KEVIN
    # =====================================================
    path(
        "notificaciones/",
        include("notificaciones.urls"),
    ),

    # =====================================================
    # CONSULTAS - SALAZAR
    # =====================================================
    path(
        "consultas/",
        include("consultas.urls"),
    ),

    # =====================================================
    # TRATAMIENTOS - SALAZAR
    # =====================================================
    path(
        "tratamientos/",
        include("tratamientos.urls"),
    ),

    # =====================================================
    # PROGRESO - SALAZAR
    # =====================================================
    path(
        "progreso/",
        include("progreso.urls"),
    ),

    # =====================================================
    # RECETAS - SALAZAR
    # =====================================================
    path(
        "recetas/",
        include("recetas.urls"),
    ),

    # =====================================================
    # CALIFICACIONES - SALAZAR
    # =====================================================
    path(
        "calificaciones/",
        include("calificaciones.urls"),
    ),

    # =====================================================
    # REPORTES - JAIRO
    # =====================================================
    path(
        "reportes/",
        include("reportes.urls"),
    ),

]
