package dev.jennifer.breathdragon

import com.presagetech.smartspectra.proto.MetricsProto

/**
 * One Presage metrics payload -> the same JSON shape the Node SDK decodes to, so the game's
 * src/signals.js `toFrame` reads it unchanged. Traces keep every sample; for single readings
 * (rate, HRV, blink, talking, landmarks, expression) only the newest one is sent.
 */
object MetricsJson {
    fun of(m: MetricsProto.Metrics): String {
        val b = StringBuilder(4096).append('{')
        val br = m.breathing
        b.append("\"breathing\":{\"rate\":").confList(br.rateList.takeLast(1))
            .append(",\"upperTrace\":").measList(br.upperTraceList).append("},")
        val c = m.cardio
        b.append("\"cardio\":{\"pulseRate\":").confList(c.pulseRateList.takeLast(1))
            .append(",\"arterialPressureTrace\":").confList(c.arterialPressureTraceList)
            .append(",\"hrv\":[")
        c.hrvList.lastOrNull()?.let { h ->
            b.append("{\"rmssd\":").num(h.rmssd).append(",\"sdnn\":").num(h.sdnn).append(",\"baevsky\":").num(h.baevsky)
                .append(",\"confidence\":").num(h.confidence.toDouble()).append(",\"stable\":").append(h.stable).append('}')
        }
        b.append("]},")
        val f = m.face
        b.append("\"face\":{\"blinking\":").detList(f.blinkingList.takeLast(1))
            .append(",\"talking\":").detList(f.talkingList.takeLast(1)).append(",\"landmarks\":[")
        f.landmarksList.lastOrNull()?.let { l ->
            b.append("{\"stable\":").append(l.stable).append(",\"value\":[")
            l.valueList.forEachIndexed { i, p -> if (i > 0) b.append(','); b.append("{\"x\":").num(p.x.toDouble()).append(",\"y\":").num(p.y.toDouble()).append('}') }
            b.append("]}")
        }
        b.append("],\"expression\":[")
        f.expressionList.lastOrNull()?.let { e ->
            b.append("{\"stable\":").append(e.stable).append(",\"scores\":[")
            e.scoresList.forEachIndexed { i, s -> if (i > 0) b.append(','); b.append("{\"type\":").append(s.typeValue).append(",\"confidence\":").num(s.confidence.toDouble()).append('}') }
            b.append("]}")
        }
        b.append("]},")
        b.append("\"eda\":{\"trace\":").measList(m.eda.traceList).append('}')
        return b.append('}').toString()
    }

    private fun StringBuilder.num(v: Double): StringBuilder = append(if (v.isFinite()) v.toString() else "null")

    private fun StringBuilder.measList(l: List<MetricsProto.Measurement>): StringBuilder {
        append('[')
        l.forEachIndexed { i, s -> if (i > 0) append(','); append("{\"value\":").num(s.value.toDouble()).append(",\"timestamp\":").append(s.timestamp).append('}') }
        return append(']')
    }

    private fun StringBuilder.confList(l: List<MetricsProto.MeasurementWithConfidence>): StringBuilder {
        append('[')
        l.forEachIndexed { i, s ->
            if (i > 0) append(',')
            append("{\"value\":").num(s.value.toDouble()).append(",\"confidence\":").num(s.confidence.toDouble())
                .append(",\"stable\":").append(s.stable).append(",\"timestamp\":").append(s.timestamp).append('}')
        }
        return append(']')
    }

    private fun StringBuilder.detList(l: List<MetricsProto.DetectionStatus>): StringBuilder {
        append('[')
        l.forEachIndexed { i, s -> if (i > 0) append(','); append("{\"detected\":").append(s.detected).append(",\"timestamp\":").append(s.timestamp).append('}') }
        return append(']')
    }
}
