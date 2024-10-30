function logmsg(msg) {
    common.getLogger("**********transaction_demand.js**********").info(msg);
}
//运力需求导入功能
actions.transaction_demand_batch_import = function ($,ns,request, response) {
    var rows = request.getBody().selectedRows;//Excel里所有的行
    logmsg("rows-----------:"+rows)

    var row;
    var lines;
    var message='';
    var insert_map=common.hashMap() //插入的map构造
    var count=0
    //对每一条数据进行操作
    for (var i = 0; i < rows.length; i++) {
        row=rows[i].header //头数据
        logmsg("row+++++++++:"+row)
        row.transaction_demand_no=$.businessNumberService.generateByCode("transaction_demand_no");
        lines=rows[i].lines.rows //明细数据
        logmsg("lines:"+lines)
        var _row_nums = null;
        for (var j = 0; j < lines.length; j++) {
            if (!_isNullOrEmpty(lines[j]._row_num)) {
                if (_row_nums == null) {
                    _row_nums = (lines[j]._row_num + 1);
                }else {
                    _row_nums = _row_nums + '/' + (lines[j]._row_num + 1);
                }
            }
        }
            try {
                insert_map.put("header",row)
                var lines_map=common.hashMap()
                lines_map.put("rows",lines)
                insert_map.put("lines",lines_map)
                $.queryService.insert("tm_transaction_demand_query", insert_map)
            } catch (e) {
                // logmsg("=======e====" + e);
                // logmsg("=======e1====" + e.msg);
                // logmsg("=======e2====" + e._row_num);
                if (!_isNullOrEmpty(e._row_num)) {
                    message+='第'+(e._row_num)+'行运力需求'+e.msg;
                }else {
                    message+='运力需求号为'+row.transaction_demand_no+'的运力需求'+e;
                }
            }
        }

    if (!common.isNullOrEmpty(message)) {
        //response.message = message
        //response.messageType = 'error'
        throw message
    } else {
        response.message = '导入完成'
    }
}