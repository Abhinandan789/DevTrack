using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace DevTrack.Application.DTOs.Jobs
{
    public class JobSearchRequest
    {
        public required string keyword { get; set; }
        public required string page { get; set; }
    }
}
