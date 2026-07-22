FROM node:20-alpine AS node
WORKDIR /app
COPY ./SCALE ./
RUN npm config set strict-ssl false
RUN npm run release
RUN npm config set strict-ssl true

FROM mcr.microsoft.com/dotnet/sdk:8.0 AS build
WORKDIR /app
COPY . ./
COPY --from=node /app/wwwroot/js ./wwwroot/js
RUN dotnet restore SCALE
RUN dotnet publish SCALE -c Release -o /app /p:UseAppHost=false

FROM mcr.microsoft.com/dotnet/aspnet:8.0
WORKDIR /app
COPY --from=build /app .
EXPOSE 80
EXPOSE 443

ENTRYPOINT ["dotnet", "SCALE.dll"]