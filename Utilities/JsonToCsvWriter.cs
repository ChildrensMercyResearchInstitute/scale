using CsvHelper;
using CsvHelper.Configuration;
using Newtonsoft.Json;
using System.Dynamic;

namespace CohortTool.Utilities
{
    public static class JsonToCsvWriter
    {
        /// <summary>
        ///  Write Json to Csv method will take ANY json content and save the content as csv to the given file path
        /// </summary>
        /// <param name="jsonContent">ANY Json string. Should not be empty or null</param>
        /// <param name="delimiter">Delimiter to the csv file. Should not be empty or null</param>
        /// <param name="filePath"> File path to save csv file. Should not be empty or null</param>
        public static void WriteJsonToCsv(string jsonContent, string delimiter, string filePath)
        {
            if (string.IsNullOrEmpty(jsonContent))
                throw new ArgumentNullException(nameof(jsonContent));
            if (string.IsNullOrEmpty(delimiter))
                throw new ArgumentNullException(nameof(delimiter));
            if (string.IsNullOrEmpty(filePath))
                throw new ArgumentNullException(nameof(filePath));

            var expandos = JsonConvert.DeserializeObject<ExpandoObject[]>(jsonContent);

            using (StreamWriter writer = new StreamWriter(filePath))
            {
                CsvConfiguration csvConfiguration = new CsvConfiguration(System.Globalization.CultureInfo.CurrentCulture);
                csvConfiguration.Delimiter = delimiter;
                using (var csv = new CsvWriter(writer, csvConfiguration))
                {
                    csv.WriteRecords((expandos as IEnumerable<dynamic>));
                }
            }
        }
    }
}
