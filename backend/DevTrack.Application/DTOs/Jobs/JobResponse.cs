using System;
using System.ComponentModel.DataAnnotations;

namespace DevTrack.Application.DTOs.Jobs
{
    /// <summary>
    /// A normalized job listing from any provider.
    /// </summary>
    public class JobResponse
    {
        public required Guid Id { get; set; }
        public required string Title { get; set; }
        public required string Company { get; set; }
        public required string Location { get; set; }
        public required string Url { get; set; }
        public string Source { get; set; } = string.Empty;
        public string Salary { get; set; } = string.Empty;
        public List<string> Tags { get; set; } = new();
        public DateTime? PostedDate { get; set; }
        public string Description { get; set; } = string.Empty;
        public string Category { get; set; } = string.Empty;
    }
}
