function logmsg(msg) {
    common.getLogger("**********go_to_shipment.js**********").info(msg);
}
//查看基础订单跳转到基础订单页面
actions.go_to_shipment = function($,namespace, request, response) {
    var rows = request.body.selectedRows;
    var row=rows[0]
    //var obl_gid_list=$.queryService.select("order_base_line").eq("shipping_advice_gid",row.shipping_advice_gid).findAll("order_base_gid")
    var shipment_gid_list=$.queryService.select("shipment").eq("order_base_gid",row.order_base_gid).findAll("shipment_gid")

    //var url='/#/l/order_base_search_main?order_base_gidin'
    var otmHost = $.preferenceService.getString("OtmHost", null, null);
    if (otmHost.indexOf('otm.trinasolar')<0) {
        otmHost="http://10.32.140.217:7778"
    }
    var LogwireHost=$.queryService.select("preference").eq("key", "Logwire1Host").find().value
    var url = otmHost+ "/GC3/bridge.jsp?to="+LogwireHost+"/otm/l/shipment_search_jump" + "?shipment_gidin";
    if(shipment_gid_list.length){
        shipment_gid_list.forEach(function (s) {
            url+=""+s.shipment_gid+",";
        })
        //url=url.substring(0,url.length-1)
        response.code = "open";
        response.data = {
            url: url
        }
        logmsg("=======跳转连接为"+url)
    }else{
        throw '该基础订单未生成运单'
    }



}