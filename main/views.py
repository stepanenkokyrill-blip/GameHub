from django.shortcuts import redirect, render
from .forms import LoginForm, RegisterForm
from django.contrib.auth import login, logout
from django.contrib.auth.decorators import login_required

from .models import Game


def home(request):
    return render(request, "home.html", {"games": Game.objects.all()})

@login_required
def dino_game(request):
    return render(request, "dino.html")

@login_required
def flappy_game(request):
    return render(request, "flappy.html")

@login_required
def hot_air_balloon_game(request):
    return render(request, "hot_air_balloon.html")

def login_view(request):
    if request.user.is_authenticated:
        return redirect('home')

    form = LoginForm(request, data=request.POST or None)
    if request.method == 'POST' and form.is_valid():
        login(request, form.get_user())
        next_url = request.GET.get('next') or request.POST.get('next')
        return redirect(next_url or 'home')

    return render(request, 'login.html', { 'form': form })


def register_view(request):
    if request.user.is_authenticated:
        return redirect('home')

    form = RegisterForm(request.POST or None)
    if request.method == 'POST' and form.is_valid():
        user = form.save()
        login(request, user)
        return redirect('home')

    return render(request, 'register.html', { 'form': form })


def logout_view(request):
    if request.method == 'POST':
        logout(request)
    return redirect('home')