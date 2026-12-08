# Introduction 
The Spatial Cohort Analysis and Location Explorer (SCALE): A HIPAA-Compliant Web Application for Mapping Health Data and Exploring Cohorts in Context
# Getting Started

## Docker-Compose
From within Visual Studio, docker-compose can be selected as a run profile. The Configuration must be set to 'Release' in order to build the full Docker images for 
the hosted services in the network. 

Alternatively 'docker-compose' may be used from the command line to build, start, and stop the docker containers in the network. 

docker-compose and docker commands must be run from the solutions root directory "...RSE_GeoMarker_Frontiers\GeoMarker.Frontiers".

> docker-compose build
> docker-compose up
> docker-compose down

## Docker

For a single container build, build from the solution root and provide the docker file with '-f' a tag name with '-t' and the context as '.'


## Debugging
To debug a container from Visual Studio, you must select only a single project configuration to launch. e.g. the launch settings "Docker" for "GeoMarker.Frontiers.Geocode" can be used 
to start the service with the debugger attached. 

# Contributing
To add additional services a new project must be added to the solution. Each project represents a single microservice in the network. 

Update the docker-compose.yml and docker-compose.override.yml files at the root of the solution to include the new service in the network.

# Client Customization
This web app allows customization of the company name in the footer as well as the company logo.


## Deployment

Create a Linux Virtual Machine - https://learn.microsoft.com/en-us/azure/virtual-machines/linux/quick-create-portal?tabs=ubuntu

Create a Azure Container Registry - https://learn.microsoft.com/en-us/azure/container-registry/container-registry-get-started-portal?tabs=azure-cli

Run azure-pipeline-{environment}.yaml pipeline to deploy docker images to Azure Container Registry (ACR).

SSH into Linux Vm and run ubuntu-20.04-with-docker.sh script.

Add the following firewall setting to the virtual machine.  
 