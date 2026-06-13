#!/bin/sh

# Copyright (C) 2022 fortiss GmbH
# author Erkan Karabulut – {@link "karabulut@fortiss.org"}
# @version 1.0
# stop ontology interface module

docker build --network host . -t ontology_interface:1.0
docker run --name ontology_interface -d --restart=always --env-file ./.env -p 8080:8080 -t ontology_interface:1.0
