function logmsg(msg) {
    common.getLogger("**********kpi_header_his_panel.js**********").info(msg);
}
/**
* kpi--》修改弹窗
*
* @param $
* @auth wy 20250715
*/
actions.kpi_header_his_panel = function ($, namespace, request, response) {

    var actionData = request.body;
    var aux = actionData.aux;//获取弹出框数据
    var ids = aux.ids;
 
    var kpi_result_his_detail = $.queryService.select("kpi_result_his").in("kpi_result_id", ids).findAll();

    response.setCode('dataset');
    response.appendCode('raw_event');
    response.appendData({
        "name": "kpi_result_his_detail",
        'value': {
            rows: kpi_result_his_detail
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
        'rawEventName': 'kpi_header_his_panel.showDialog',
        'rawEventData': 'data'
    }));
    // var dataSetMap = {
    //     'name': 'kpi_data_change_panel',
    //     'value': row
    // };
    // response.appendData(dataSetMap);
    // response.appendCode('dataset');


};
