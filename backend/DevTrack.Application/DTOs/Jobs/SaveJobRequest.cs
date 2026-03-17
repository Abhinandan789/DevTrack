using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace DevTrack.Application.DTOs.Jobs
{
    public class SaveJobRequest
    {
        public required Guid JobId { get; set; }
        public required string Title { get; set; }
        public required string Company { get; set; }
        public required string Location { get; set; }
        public required string Url { get; set; }
    }
}
