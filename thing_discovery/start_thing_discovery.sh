#!/bin/bash

# Copyright (C) 2022 fortiss GmbH
# author Erkan Karabulut – {@link "karabulut@fortiss.org"}
# @version 1.0
# stop thing discovery module

docker build --network host . -t thing_discovery:1.0
# --network host is required for mDNS advertisement (DISCOVERY_MODE=mdns) so that
# multicast DNS packets reach the local network. It is harmless in coaty mode.
docker run --name thing_discovery -d --network host --env-file=.env --restart=always thing_discovery:1.0
