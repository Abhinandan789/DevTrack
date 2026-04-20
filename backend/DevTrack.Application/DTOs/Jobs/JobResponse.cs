using System;
using System.ComponentModel.DataAnnotations;

namespace DevTrack.Application.DTOs.Jobs
{
    public class JobResponse
    {
        public required Guid Id { get; set; }
        public required string Title { get; set; }
        public required string Company { get; set; }
        public required string Location { get; set; }
        public required string Url { get; set; }
        public string Source { get; set; } = string.Empty;
    }
}
