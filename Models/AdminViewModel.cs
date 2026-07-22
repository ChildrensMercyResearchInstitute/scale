using CohortTool.Core.Models.Entities;
using Microsoft.AspNetCore.Mvc;

namespace CohortTool.Models;

public class AdminViewModel
{
    public List<AnalysesProcessed> AllAnalyses { get; set; } = new List<AnalysesProcessed>();
    [BindProperty]
    public DateTimeOffset? StartDate { get; set; } = DateTimeOffset.UtcNow.Date.AddDays(-7);
    [BindProperty]
    public DateTimeOffset? EndDate { get; set; } = DateTimeOffset.UtcNow.Date;
    [BindProperty]
    public List<string> UserIds { get; set; } = new();
    [BindProperty]
    public List<string> GeographyTypes { get; set; } = new();
    [BindProperty]
    public List<string> AnalysisTypes { get; set; } = new();
    public List<string> UserIdOptions { get; set; } = new List<string>();
    public List<string> GeographyTypeOptions { get; } = new() { "Census Tract", "County" };
    public List<string> AnalysisTypeOptions { get; } = new(){"Percent Minoritized Population", "Low Income Status", "Child Opportunity Index"};
}
