package dev.jennifer.breathdragon

import com.presagetech.smartspectra.proto.MetricsProto
import com.presagetech.smartspectra.proto.PointTypes
import org.json.JSONObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import java.io.File

class MetricsJsonTest {
    private fun meas(v: Float, t: Long) = MetricsProto.Measurement.newBuilder().setValue(v).setTimestamp(t).build()
    private fun conf(v: Float, c: Float, t: Long) =
        MetricsProto.MeasurementWithConfidence.newBuilder().setValue(v).setConfidence(c).setStable(true).setTimestamp(t).build()

    /** A payload with every metric the game uses, as the SDK would deliver it. */
    fun sample(): MetricsProto.Metrics {
        val breathing = MetricsProto.Breathing.newBuilder()
            .addRate(conf(7.5f, 80f, 1_000_000))
            .addUpperTrace(meas(0.2f, 1_000_000)).addUpperTrace(meas(0.6f, 1_033_000))
        val cardio = MetricsProto.Cardio.newBuilder()
            .addPulseRate(conf(72f, 90f, 1_000_000))
            .addArterialPressureTrace(conf(0.4f, 70f, 1_000_000))
            .addHrv(MetricsProto.Hrv.newBuilder().setRmssd(48.0).setSdnn(51.0).setBaevsky(90.0).setConfidence(70f).setStable(true))
        val lm = MetricsProto.Landmarks.newBuilder().setStable(true)
        repeat(478) { i -> lm.addValue(PointTypes.Point2dFloat.newBuilder().setX(i.toFloat()).setY(2f * i)) }
        val face = MetricsProto.Face.newBuilder()
            .addBlinking(MetricsProto.DetectionStatus.newBuilder().setDetected(true).setTimestamp(1_000_000))
            .addTalking(MetricsProto.DetectionStatus.newBuilder().setDetected(false).setTimestamp(1_000_000))
            .addLandmarks(lm)
            .addExpression(MetricsProto.Expression.newBuilder().setStable(true)
                .addScores(MetricsProto.ExpressionScore.newBuilder().setTypeValue(5).setConfidence(82f))   // happy
                .addScores(MetricsProto.ExpressionScore.newBuilder().setTypeValue(6).setConfidence(10f)))  // neutral
        val eda = MetricsProto.Eda.newBuilder().addTrace(meas(1.1f, 1_000_000)).addTrace(meas(1.3f, 1_100_000))
        return MetricsProto.Metrics.newBuilder().setBreathing(breathing).setCardio(cardio).setFace(face).setEda(eda).build()
    }

    @Test fun everyMetricLandsInTheShapeTheGameReads() {
        val json = MetricsJson.of(sample())
        val o = JSONObject(json)
        assertEquals(7.5, o.getJSONObject("breathing").getJSONArray("rate").getJSONObject(0).getDouble("value"), 1e-6)
        assertEquals(2, o.getJSONObject("breathing").getJSONArray("upperTrace").length())
        assertEquals(72.0, o.getJSONObject("cardio").getJSONArray("pulseRate").getJSONObject(0).getDouble("value"), 1e-6)
        assertEquals(48.0, o.getJSONObject("cardio").getJSONArray("hrv").getJSONObject(0).getDouble("rmssd"), 1e-6)
        assertTrue(o.getJSONObject("face").getJSONArray("blinking").getJSONObject(0).getBoolean("detected"))
        assertEquals(478, o.getJSONObject("face").getJSONArray("landmarks").getJSONObject(0).getJSONArray("value").length())
        assertEquals(5, o.getJSONObject("face").getJSONArray("expression").getJSONObject(0).getJSONArray("scores").getJSONObject(0).getInt("type"))
        assertEquals(2, o.getJSONObject("eda").getJSONArray("trace").length())
        // hand the same JSON to the JS side's test (tests/native.test.js)
        File("build/metrics-sample.json").writeText(json)
    }

    @Test fun anEmptyPayloadIsStillValidJson() {
        JSONObject(MetricsJson.of(MetricsProto.Metrics.getDefaultInstance()))
    }
}
