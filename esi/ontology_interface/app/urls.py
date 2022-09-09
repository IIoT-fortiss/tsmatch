"""
Copyright (C) 2022 fortiss GmbH
@author Erkan Karabulut – karabulut@fortiss.org
@version 1.0
Django URL matching
"""

from django.urls import path

from . import views

urlpatterns = [
    path('', views.set_ontology, name='set_ontology'),
]
