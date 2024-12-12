function logmsg(msg) {
    common.getLogger("**********scp_shipping_advice_import.js**********").info(msg);
}
//SCP发货通知导入功能
actions.scp_shipping_advice_batch_import = function ($,ns,request, response) {
    var rows = request.getBody().selectedRows;//Excel里所有的行
    var row;
    var line;
    var message='';
    var insert_map=common.hashMap() //插入的map构造
    var count=0
    //对每一条数据进行操作
    for (var i = 0; i < rows.length; i++) {
        row=rows[i].header //头数据
        logmsg("开始的bu为"+row.execute_bu)
        if ("CMBU".equals(row.execute_bu)){
            //表示组件BU
            row.shipping_advice_refer_id=$.businessNumberService.generateByCode("shipping_advice_refer_id");
            line=rows[i].line.rows //明细数据
            var _row_nums = null;
            for (var j = 0; j < line.length; j++) {
                if (!_isNullOrEmpty(line[j]._row_num)) {
                    if (_row_nums == null) {
                        _row_nums = (line[j]._row_num + 1);
                    }else {
                        _row_nums = _row_nums + '/' + (line[j]._row_num + 1);
                    }
                }
            }
            //处理头region和合同PI不赋值的问题
            row.region=line[0].region
            row.pi_number=line[0].gpi_no
            row.inco_term=line[0].inco_term
            row.customer_inco_term=line[0].customer_inco_term
            //判断是否已存在
            var list=$.queryService.select("tm_scp_shipping_advice_query").eq("shipping_advice_refer_id",row.shipping_advice_refer_id).findAll()
            if (list.length>0){
                //已存在
                message+='第'+ _row_nums + '发货通知行号为'+row.shipping_advice_refer_id+'的数据已存在,不能重复导入;'
            }else {
                //执行新增
                try {
                    insert_map.put("header",row)
                    var line_map=common.hashMap()
                    line_map.put("rows",line)
                    insert_map.put("line",line_map)
                    logmsg("导入之前的数据为"+common.toJson(insert_map))
                    $.queryService.insert("tm_scp_shipping_advice_query", insert_map)
                } catch (e) {
                    if (!_isNullOrEmpty(e._row_num)) {
                        message+='第'+(e._row_num)+'行发货通知'+e.msg;
                    }else {
                        message+='发货通知行号为'+row.shipping_advice_refer_id+'的发货通知'+e;
                    }
                }
            }
        }
    }
    if (!common.isNullOrEmpty(message)) {
        throw message
    } else {
        response.message = '导入完成'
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
