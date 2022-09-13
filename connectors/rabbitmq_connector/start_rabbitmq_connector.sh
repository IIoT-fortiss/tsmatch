#!/bin/bash

# Copyright (C) 2022 fortiss GmbH
# author Erkan Karabulut – {@link "karabulut@fortiss.org"}
# @version 1.0
# start efpf connector module

docker build . -t rabbitmq_connector:1.0
docker run -d --name rabbitmq_connector --env-file=.env --restart=always rabbitmq_connector:1.0
