function logmsg(msg) {
    common.getLogger("**********kpi_data_change_panel.js**********").info(msg);
}
/**
* kpi--》修改弹窗
*
* @param $
* @auth wy 20250715
*/
actions.kpi_data_change_panel = function ($, namespace, request, response) {
    var rows = request.body.selectedRows;
    var row = rows[0];


    var ScriptEngineManager = Java.type("javax.script.ScriptEngineManager")
    var myScriptEngineManager = new ScriptEngineManager()
    var scriptEngine = Java.type("javax.script.ScriptEngine");
    scriptEngine = myScriptEngineManager.getEngineByName("js")


    // var ob_id_list=common.arrayList()
    // rows.forEach(function (row) {
    //     ob_id_list.add(row.id)
    //     row._TX_CODE="I"
    // })
    var kpi_result_id = row.get("id");
    row.put("remark2_new", row.get("remark2"))
    var kpi_result_detail_list = $.queryService.select("kpi_result_detail_active").in("kpi_result_id", kpi_result_id).findAll();
    kpi_result_detail_list.forEach(function (detail) {
        detail.put("kpi_count_new", detail.get("kpi_count"))
        detail.put("deduction_amount_new", detail.get("deduction_amount"))
        detail.put("fine_amount_new", detail.get("fine_amount"))
        detail.put("kpi_ratio_new", detail.get("kpi_ratio"))
        detail.put("kpi_rating_new", detail.get("kpi_rating"))
        detail._TX_CODE = "I";
    });

    response.setCode('dataset');
    response.appendCode('raw_event');
    response.appendData({
        "name": "kpi_data_change_panel__kpi_result_detail",
        'value': {
            rows: kpi_result_detail_list
        }
    });

    /*response.setCode('dataset')
    response.appendCode('raw_event')
    response.appendData({
        "name": "obIdData",
        'value': {
            rows: ob_list
        }
    })*/
    response.appendData(common.arrayList({
        'rawEventName': 'kpi_data_change_panel.showDialog',
        'rawEventData': 'data'
    }));
    var dataSetMap = {
        'name': 'kpi_data_change_panel',
        'value': row
    };
    response.appendData(dataSetMap);
    response.appendCode('dataset');


};
