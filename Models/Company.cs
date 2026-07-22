namespace CohortTool.Models.Configuration
{
    public static class Company
    {
        public static string? Name { get; set; } = string.Empty;
        public static string? LogoURL { get; set; } = string.Empty;
        public static string? LogoHeight { get; set; } = string.Empty;
        public static string? LogoWidth { get; set; } = string.Empty;
        public static string? FaviconUrl { get; set; } = string.Empty;
        public static string? SupportContactInformation { get; set; } = string.Empty;
        public static string GetLogoImg(string link = "")
        {
            if (string.IsNullOrEmpty(LogoURL))
                return string.Empty;
            string linkHref = string.IsNullOrEmpty(link) ? "" : $"href={link}";
            string img = $"<a class=\"navbar-brand\" {linkHref}><img src={LogoURL}";
            if (!string.IsNullOrEmpty(LogoHeight) && !string.IsNullOrEmpty(LogoWidth))
                return $"{img} height={LogoHeight} width={LogoWidth}></a>";
            return img + "/></a>";
        }
    }
}
