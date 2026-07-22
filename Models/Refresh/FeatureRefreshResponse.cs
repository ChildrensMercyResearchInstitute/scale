namespace CohortTool.Models.Refresh
{
    public class FeatureRefreshResponse
    {
        public bool Success { get; set; } = false;
        public string Message { get; set; } = string.Empty;
        public string Features { get; set; } = string.Empty;
        public List<double>? DataBreaks { get; set; }
        public List<double>? AltDataBreaks { get; set; }
        public string DataUnit { get; set; } = string.Empty;
        public string AltDataUnit { get; set; } = string.Empty;
        public string LegendTitle { get; set; } = string.Empty;
        public string AltLegendTitle { get; set; } = string.Empty;
        public string Target { get; set; } = string.Empty;
    }
}
