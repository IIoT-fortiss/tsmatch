#!/bin/bash

# Copyright (C) 2022 fortiss GmbH
# author Erkan Karabulut – {@link "karabulut@fortiss.org"}
# @version 1.0
# stop thing discovery module

docker build --network host . -t thing_discovery:1.0
docker run --name thing_discovery -d -p 5000:5000 --env-file=.env --restart=always thing_discovery:1.0
