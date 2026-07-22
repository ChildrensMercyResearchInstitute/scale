using CohortTool.Core.Models.Geocode;
using System.Dynamic;

namespace CohortTool.Models
{
    /// <summary>
    /// File MetaData with valid records to process.
    /// </summary>
    public class FileMetaData
    {
        public const int ErrorThresholdPercentage = 50;
        public List<GeoCodedAddress> ValidRecords { get; set; } = new List<GeoCodedAddress>();
        public Dictionary<int, string> FileErrors { get; set; } = new Dictionary<int, string>();
        public int TotalRecordCount { get; set; }
        public int InValidRecordCount => TotalRecordCount - ValidRecords.Count;
        public bool FileAcceptence => Decimal.Divide(InValidRecordCount, TotalRecordCount) * 100 <= ErrorThresholdPercentage;
        public List<dynamic> AllRecords { get; set; } = new List<dynamic>();
    }
}
