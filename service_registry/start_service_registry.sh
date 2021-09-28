#!/bin/sh

docker build . -t service_registry:1.0
docker run -d -p 8000:8000 --env-file=.env --restart=always -t service_registry:1.0
