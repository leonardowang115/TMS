function logmsg(msg) {
    common.getLogger("**********bpm_shipping_advice_import.js**********").info(msg);
}
//bpm发货通知导入功能
actions.bpm_shipping_advice_batch_import = function ($,ns,request, response) {
    var rows = request.getBody().selectedRows;//Excel里所有的行
    logmsg("rows-----------:" + rows)

    var row;
    var lines;
    var message = '';
    var insert_map = common.hashMap() //插入的map构造
    var count = 0
    //对每一条数据进行操作
    for (var i = 0; i < rows.length; i++) {
        row = rows[i].header //头数据
        logmsg("row+++++++++:" + row)
        row.shipping_advice_no = $.businessNumberService.generateByCode("shipping_advice_no");
        lines = rows[i].lines.rows //明细数据
        logmsg("lines:" + lines)
        var _row_nums = null;
        for (var j = 0; j < lines.length; j++) {
            if (!_isNullOrEmpty(lines[j]._row_num)) {
                if (_row_nums == null) {
                    _row_nums = (lines[j]._row_num + 1);
                } else {
                    _row_nums = _row_nums + '/' + (lines[j]._row_num + 1);
                }
            }
        }
        try {
            insert_map.put("header", row)
            var lines_map = common.hashMap()
            lines_map.put("rows", lines)
            insert_map.put("lines", lines_map)
            $.queryService.insert("tm_bpm_shipping_advice_query", insert_map)
        } catch (e) {
            // logmsg("=======e====" + e);
            // logmsg("=======e1====" + e.msg);
            // logmsg("=======e2====" + e._row_num);
            if (!_isNullOrEmpty(e._row_num)) {
                message += '第' + (e._row_num) + '行发货通知' + e.msg;
            } else {
                message += '发货通知号为' + row.shipping_advice_no + '的发货通知' + e;
            }
        }
    }
}

// 判断一个对象是否为 null（如果是字符串的话，还判断其是否为空白字符串）
var _isNullOrEmpty = function(obj) {
    if (typeof(obj) == "undefined") {
        return true
    }
    else if (obj == null) {
        return true
    }
    else {
        if (obj instanceof String && obj.trim().length() == 0) {
            return true
        }
        else {
            return false
        }
    }
}
