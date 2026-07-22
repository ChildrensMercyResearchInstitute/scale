namespace CohortTool.Models
{
    public class StylePreferences
    {
        public int SwatchIndex { get; set; } = 0;

        public int Transparency { get; set; } = 0;

        public int Radius { get; set; } = 5;

        public int Blur { get; set; } = 0;

        public bool Mirror { get; set; } = true;

        public int Precision { get; set; } = 3;

        public bool CohortAltFlag { get; set; } = false;
    }
}
