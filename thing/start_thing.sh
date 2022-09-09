#!/bin/sh

# Copyright (C) 2022 fortiss GmbH
# author Erkan Karabulut – {@link "karabulut@fortiss.org"}
# @version 1.0
# stop thing module

docker build . -t thing:1.0
docker run --name thing -d --privileged --restart=always -t thing:1.0
