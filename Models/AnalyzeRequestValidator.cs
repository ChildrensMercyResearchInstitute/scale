using CohortTool.Core.Models.Geocode;
using CsvHelper;
using CsvHelper.Configuration;
using FluentValidation;
using Microsoft.Extensions.Options;
using SCALE.Resources;
using System.Globalization;
using System.Text.RegularExpressions;

namespace CohortTool.Models
{
    public class AnalyzeRequestValidator : AbstractValidator<AnalysisViewModel>
    {
        private readonly long _expectedFileSizeInBytes = 25000000;
        private readonly static List<string> CONTENT_TYPES = new List<string> { "text/csv" };
        private FileUploadConfig _config;
        public AnalyzeRequestValidator(IOptions<FileUploadConfig> config)
        {
            _config = config.Value;
            ClassLevelCascadeMode = CascadeMode.Stop;
            RuleLevelCascadeMode = CascadeMode.Stop;
            var fileSizeInMb = (_expectedFileSizeInBytes / 1024f) / 1024f;
            RuleSet("Base", () =>
            {
                RuleFor(x => x.File).NotNull().WithMessage(Messages.ValidatorController_FileNullMessage);

                When(x => x.File != null, () =>
                {
                    RuleFor(x => x.File!.ContentType).NotNull().NotEmpty();
                    RuleFor(x => x.File!.ContentType).Must(x => CONTENT_TYPES.Contains(x)).WithMessage(Messages.ValidatorController_FileIncorrectContentTypeMessage);
                    RuleFor(x => x.File).Must(x => MaxFileSize(x!)).WithMessage(string.Format(Messages.ValidatorController_FileExceedsSize, Math.Ceiling(fileSizeInMb).ToString() + " MB"));
                    RuleFor(x => x.File).Must(x => RecordHeaderHasNoDuplicates(x!)).WithMessage(Messages.ValidatorController_FileDuplicateHeadersMessage);
                    RuleFor(x => x.File).Must(x => RecordSchemaGeocoded(x!)).WithMessage(Messages.ValidatorController_FileIncorrectSchemaGeocodedMessage);
                    RuleFor(x => x.File).Must(x => ValidateFileName(x!)).WithMessage(Messages.ValidatorController_ValidateFileName);
                });
            });

            RuleSet("RaceEthnicity", () =>
            {
                When(x => x.File != null, () =>
                {
                    RuleFor(x => x.File).Must(x => RecordSchemaRaceEthnicity(x!)).WithMessage(Messages.ValidatorController_FileIncorrectSchemaRaceEthnicity);
                });
                When(x => x.File == null, () =>
                {
                    RuleFor(f => f).Must(x => RaceEthnicity(x!)).WithMessage(Messages.ValidatorController_FileIncorrectSchemaRaceEthnicity);
                });
            });
            RuleSet("FileContent", () =>
            {
                When(x => x.File != null, () =>
                {
                    RuleFor(f => f).Custom(ValidateFileContent);
                });
            });
        }

        protected bool RecordHeaderHasNoDuplicates(IFormFile file)
        {
            using (var reader = new StreamReader(file.OpenReadStream()))
            {
                var header = reader.ReadLine();
                if (header == null) return false;
                var headerArray = header.Split(',');

                return headerArray.Distinct().Count() == headerArray.Count();
            }
        }

        protected bool MaxFileSize(IFormFile file)
        {
            return file?.Length < _expectedFileSizeInBytes;
        }

        protected bool ValidateFileName(IFormFile file)
        {
            var fileName = file.FileName;
            var fileNameWithoutExtension = Path.GetFileNameWithoutExtension(fileName);
            Regex regularExpression = new Regex("^[a-zA-Z0-9-_]*$");
            bool ValidFileName = regularExpression.IsMatch(fileNameWithoutExtension);
            return ValidFileName;
        }
        protected bool RecordSchemaGeocoded(IFormFile file)
        {
            using (var reader = new StreamReader(file.OpenReadStream()))
            {
                var header = reader.ReadLine();
                if (header == null) return false;
                string[] headerArray = header.Split(',');

                return headerArray.Contains("lat", StringComparer.OrdinalIgnoreCase) &&
                       headerArray.Contains("lon", StringComparer.OrdinalIgnoreCase);
            }
        }
        protected bool RecordSchemaRaceEthnicity(IFormFile file)
        {
            using (var reader = new StreamReader(file.OpenReadStream()))
            {
                var header = reader.ReadLine();
                if (header == null) return false;
                string[] headerArray = header.Split(',');


                return headerArray.Contains("race", StringComparer.OrdinalIgnoreCase) &&
                       headerArray.Contains("ethnicity", StringComparer.OrdinalIgnoreCase);
            }
        }
        /// <summary>
        /// This mainly to handle race and ethnicity column existence from Temp["Records"]
        /// </summary>
        /// <param name="model"></param>
        /// <returns></returns>
        protected bool RaceEthnicity(AnalysisViewModel model)
        {
            var raceEthnicityValueCount = model.FileMetaData?.ValidRecords.Where(x => x.Race == null && x.Ethnicity == null);
            if (raceEthnicityValueCount == null)
                return true;
            if (raceEthnicityValueCount.Count() != model.FileMetaData.ValidRecords.Count())
                return true;
            return false;

        }
        /// <summary>
        /// Isolate valid and invalid rows based on different file content validations such as 
        /// 1. Column count should match with expected header values
        /// 2. Field value should not be empty and type should match. 
        /// 3. Race value should be in configured values list.
        /// 4. Ethnicity value should be in configured values list.
        /// </summary>
        /// <param name="model"></param>
        /// <param name="context"></param>
        private void ValidateFileContent(AnalysisViewModel model, ValidationContext<AnalysisViewModel> context)
        {
            try
            {
                CsvConfiguration csvConfig = new(CultureInfo.InvariantCulture)
                {
                    HeaderValidated = null,
                    MissingFieldFound = null,
                    PrepareHeaderForMatch = args => args.Header.ToLower(CultureInfo.CurrentCulture)
                };
                if (model.File != null)
                {
                    int totalRecordCount = 0;
                    FileMetaData fileMetadata = new();
                    using var reader = new StreamReader(model.File.OpenReadStream());
                    using (var csvReader = new CsvReader(reader, csvConfig))
                    {
                        csvReader.Read();
                        csvReader.ReadHeader();
                        var fileHeaders = csvReader.HeaderRecord;
                        var existRaceEthnicityColumn = fileHeaders.Contains("race", StringComparer.OrdinalIgnoreCase) &&
                                                       fileHeaders.Contains("ethnicity", StringComparer.OrdinalIgnoreCase);
                        while (csvReader.Read())
                        {
                            fileMetadata.AllRecords.Add(csvReader.GetRecord<dynamic>());
                            if (!ValidDataType(csvReader, fileMetadata, fileHeaders))
                            {
                                totalRecordCount++;
                                continue;
                            }

                            if (existRaceEthnicityColumn)
                            {
                                bool validRace = ValidateRaceValues(csvReader, fileMetadata);
                                bool validEthnicity = ValidateEthnicityValues(csvReader, fileMetadata);

                                if (validRace && validEthnicity)
                                {
                                    fileMetadata.ValidRecords.Add(csvReader.GetRecord<GeoCodedAddress>());
                                }
                            }
                            else
                            {
                                fileMetadata.ValidRecords.Add(csvReader.GetRecord<GeoCodedAddress>());
                            }


                            totalRecordCount++;
                        }

                        fileMetadata.TotalRecordCount = totalRecordCount;

                        model.FileMetaData = fileMetadata;
                    }
                }
            }
            catch (Exception ex)
            {
                context.AddFailure($"{ex.Message}");
            }

        }



        /// <summary>
        /// Validate empty values and data types of the file content.
        /// </summary>
        /// <param name="expectedHeaderCount"></param>
        /// <param name="csvReader"></param>
        /// <param name="fileMetadata"></param>
        /// <returns></returns>
        private bool ValidDataType(CsvReader csvReader, FileMetaData fileMetadata, string[] fileHeaders)
        {
            if (csvReader.Parser.Count != fileHeaders.Length)
            {
                fileMetadata.FileErrors.Add(csvReader.Parser.Row, string.Format(Messages.ValidatorController_InvalidFileContent,
                                                                  "Unable to map row values with file headers. " +
                                                                  "If you have multiple values for a given column, " +
                                                                  "please put them in double quotes with comma separator."));
                return false;

            }
            for (int i = 0; i < csvReader.Parser.Count; i++)
            {
                string columnName = fileHeaders[i].ToLower(CultureInfo.CurrentCulture);

                if (csvReader.Parser[i] == null && string.IsNullOrEmpty(csvReader.Parser[i]))
                {
                    fileMetadata.FileErrors.Add(csvReader.Parser.Row, string.Format(Messages.ValidatorController_InvalidFileContent,
                                                                          "Empty field. Field Name: " + columnName));

                    return false;
                }
                try
                {
                    switch (columnName)
                    {
                        case "lat":
                        case "lon":
                            _ = Convert.ToDouble(csvReader.Parser[i]);
                            break;
                        default: break;
                    }
                }
                catch
                {
                    fileMetadata.FileErrors.Add(csvReader.Parser.Row, string.Format(Messages.ValidatorController_InvalidFileContent,
                                                                          "Invalid field type. Field Name: " + columnName));

                    return false;

                }
            }

            return true;
        }
        /// <summary>
        /// Validate if Race values are in _config.RaceValues list
        /// </summary>
        /// <param name="csvReader"></param>
        /// <param name="fileMetaData"></param>
        /// <returns></returns>
        private bool ValidateRaceValues(CsvReader csvReader, FileMetaData fileMetaData)
        {
            List<string> expectedRaceValues = _config.RaceValues.ConvertAll(d => d.ToLower(CultureInfo.CurrentCulture));

            var record = csvReader.GetRecord<GeoCodedAddress>();
            if (!string.IsNullOrEmpty(record?.Race))
            {
                string[] raceValues = record.Race.Split(',');
                foreach (string raceValue in raceValues)
                {
                    if (!expectedRaceValues.Contains(raceValue.Trim().ToLower(CultureInfo.CurrentCulture)))
                    {
                        fileMetaData.FileErrors.Add(csvReader.Parser.Row, string.Format(Messages.ValidatorController_InvalidFileContent,
                                                                          "Invalid Race value: " + raceValue));
                        return false;
                    }
                }

            }
            else
            {
                fileMetaData.FileErrors.Add(csvReader.Parser.Row, string.Format(Messages.ValidatorController_InvalidFileContent,
                                                                          "Race value cannot be empty"));
                return false;

            }
            return true;
        }

        /// <summary>
        /// Validate if Ethnicity value is in _config.EthnicityValues list
        /// </summary>
        /// <param name="csvReader"></param>
        /// <param name="fileMetaData"></param>
        /// <returns></returns>
        private bool ValidateEthnicityValues(CsvReader csvReader, FileMetaData fileMetaData)
        {
            List<string> expectedEthnicityValues = _config.EthnicityValues.ConvertAll(d => d.ToLower(CultureInfo.CurrentCulture));

            var record = csvReader.GetRecord<GeoCodedAddress>();
            if (!string.IsNullOrEmpty(record?.Ethnicity))
            {
                if (!expectedEthnicityValues.Contains(record.Ethnicity.Trim().ToLower(CultureInfo.CurrentCulture)))
                {
                    fileMetaData.FileErrors.Add(csvReader.Parser.Row, string.Format(Messages.ValidatorController_InvalidFileContent,
                                                                          "Invalid Ethnicity value"));
                    return false;

                }
            }
            else
            {
                fileMetaData.FileErrors.Add(csvReader.Parser.Row, string.Format(Messages.ValidatorController_InvalidFileContent,
                                                                          "Ethnicity value cannot be empty"));

                return false;
            }
            return true;
        }
    }
}
