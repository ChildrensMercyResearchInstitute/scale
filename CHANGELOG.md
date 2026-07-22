# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## 1.3.0

### Added

- Direct sign on support with EntraID

### Fixed

- Session state overwrite of loaded state

## 1.2.2

### Fixed

- 'Hispanic/Latino' race values from input file no longer cause errors and get categorized as 'Other or Multiracial.' 

## 1.2.1

### Update

- Refresh Access token when expired. 

## 1.2.0

### Added:

- ETL process loads the Child Opportunity Index(COI) from data.diversitydatakids.org into our database.
- COI Delegate to queries and decorates tract geometries.
- COI Levels as a Legend in the comparison map.
- COI attributes are added tract pop details. 
- Select All Dropdown Item in the admin stats page while filtering users and adjusted selected count.
- Export for Admin Stats

### Updated

- Geometries endpoints to load geometries based on configured Vintage.
- Database Repository to query COI Table.
- Summary table with COI Level National, R & Z Scores percentage against Total Child Population in the respective geometries. 
- ETL process to take parameters
- Map will move to keep the detail popup to stay on screen if partically hidden
## 1.1.4

### Fixed:

- Intermittent progress line flash during page load

## 1.1.3

### Updated:

- Contact Us ServiceNow Instructions

## 1.1.2

### Updated:

- Add dismiss link to screen size warning

## 1.1.1

### Updated:

- Messaging when browser size is under recommended size

### Fixed:

- Inconsistency in study area selection

## 1.1.0

### Updated:

- Upgraded to .NET 8
- Updated NuGet packages

### Fixed:

- Saved state if token expires
- Intermittent error on Sign Out 

## 1.0.0

### Updated:

- UAT UI Feedback.
- Updated to OpenIddict 5.
- GeoMarker API calls are changed to Swagger Client API.

## 1.0.0-Prerelease

### Added

- Scale ETL to gather data and shapes using cesus apis.
- Scale Application.
