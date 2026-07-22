using NetTopologySuite.Features;
using NetTopologySuite.Geometries;
using NetTopologySuite.IO;
using Newtonsoft.Json;

namespace CohortTool.Utilities
{
    public static class FeatureSerializer
    {
        public static string SerializeFeatures(FeatureCollection features)
        {
            var json = string.Empty;
            var serializer = GeoJsonSerializer.Create(new GeometryFactory());
            using (var stringWriter = new StringWriter())
            using (var jsonWriter = new JsonTextWriter(stringWriter))
            {
                serializer.Serialize(jsonWriter, features);
                json = stringWriter.ToString();
            }
            return json;
        }
    }
}
