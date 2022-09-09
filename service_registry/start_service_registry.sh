#!/bin/sh

# Copyright (C) 2022 fortiss GmbH
# author Erkan Karabulut – {@link "karabulut@fortiss.org"}
# @version 1.0
# stop service registry module

docker build . -t service_registry:1.0
docker run --name service_registry -d -p 8000:8000 --env-file=.env --restart=always -t service_registry:1.0
