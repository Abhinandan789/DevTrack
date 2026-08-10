using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace DevTrack.Application.DTOs.Jobs
{
    /// <summary>
    /// A saved job plus when it was saved.
    /// </summary>
    public class SavedJobResponse
    {
        public Guid Id { get; set; }
        public Guid JobId { get; set; }
        public string Title { get; set; } = string.Empty;
        public string Company { get; set; } = string.Empty;
        public string Location { get; set; } = string.Empty;
        public string Url { get; set; } = string.Empty;
        public string Source { get; set; } = string.Empty;
        public string Salary { get; set; } = string.Empty;
        public List<string> Tags { get; set; } = new();
        public DateTime? PostedDate { get; set; }

        public DateTime SavedAt { get; set; }
    }
}
