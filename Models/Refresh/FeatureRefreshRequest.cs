using CohortTool.Core.Models.Decoration;

namespace CohortTool.Models.Refresh
{
    public class FeatureRefreshRequest
    {
        public ShapeType Geography { get; set; }
        public ShapeDataType DataType { get; set; }
        public List<string> StudyArea { get; set; } = new List<string>();
        public string Target { get; set; } = string.Empty;
        public List<List<double>> AddressPoints { get; set; } = new List<List<double>>();
    }
}
