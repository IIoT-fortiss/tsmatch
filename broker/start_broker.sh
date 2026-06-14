#!/bin/sh

# Copyright (C) 2022 fortiss GmbH
# author Erkan Karabulut – {@link "karabulut@fortiss.org"}
# @version 1.0
# Start mqtt broker

docker build --network host . -t broker:1.0
docker run --name broker -d --restart=always --env-file ./.env --network host broker:1.0
