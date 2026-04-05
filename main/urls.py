from django.urls import path
from . import views

urlpatterns = [
    path('', views.home, name='home'),
    path('games/dino/', views.dino_game, name='dino_game'),
    path('games/flappy/', views.flappy_game, name='flappy_game'),
    path('games/hot-air-balloon/', views.hot_air_balloon_game, name='hot_air_balloon_game'),
    path('login/', views.login_view, name='login'),
    path('register/', views.register_view, name='register'),
    path('logout/', views.logout_view, name='logout'),
]
