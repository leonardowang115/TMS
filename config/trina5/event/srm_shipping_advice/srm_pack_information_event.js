var ReportData = Java.type("logwire.core.meta.report.ReportData")
/**
* 新增SRM装箱资料表
* 描述: 1、装箱资料新增时效验项目、提货地
* @param $
* @auth hss 20241120
*/
eventHandlers.tm_pack_information_before = function ($, event) {
    logger.info("===================开始执行》插入前效验========================")
    var data = event.data.data;
   logger.info(common.toJson(data));
    //新增业务，判断提货地是否存在(详细地址)12/03
    var orgLocation = $.queryService.select("md_location").eq("description",data.source_destination).findAll("id","name");
    if(orgLocation.size()==0){
        logger.info("===================校验始发地========================"+data.source_destination)
        var args =[data.source_destination];
       throw '第'+(data._row_num+1)+'行'+$.getProject().getMessageSourceAccessor().getMessage("response.pack_information.source_location_name_empty", args, "默认内容");
    }else{
        event.data.data.source_location_id=orgLocation.get(0).id;
        event.data.data.source_location_name=orgLocation.get(0).name;
    }
    //查询项目是否存在
    if(data.project_code!=null && data.project_code!=""){
        var project = $.queryService.select("md_project").eq("project_code",data.project_code).findAll("description");
        if(project.size()==0){
            logger.info("===================校验项目========================"+data.project_code)
            var args =[data.project_code];
            throw '第'+(data._row_num+1)+'行'+ $.getProject().getMessageSourceAccessor().getMessage("response.pack_information.project_empty", args, "默认内容");
        }else{
            event.data.data.project_name=project.get(0).description;//项目说明就是名称
        }
    }

    //车型箱型 md_equipment
    if(data.equipment!=null && data.equipment!=""){
        var boxCar = $.queryService.select("md_equipment").eq("code",data.equipment).findAll("id");
        if(boxCar.size()==0){
            logger.info("===================校验车型========================"+data.equipment)
            var args =[data.equipment];
            throw '第'+(data._row_num+1)+'行'+ $.getProject().getMessageSourceAccessor().getMessage("response.pack_information.boxCar_empty", args, "默认内容");
        }else{
            event.data.data.equipment_id=boxCar.get(0).id;//车型箱型
        }
    }
    //供应商效验
    if(data.supplier!=null && data.supplier!=""){
        var supplerList;
        var selects = $.queryService.select("md_supplier_query")
         if(data.data_source =="SRM"){
            supplerList = selects.eq("code",data.supplier).findAll("id","name","code");
         }else{
            supplerList = selects.eq("name",data.supplier).findAll("id","name","code");
         }
        if(supplerList.size()==0){
            var args =[data.supplier];
            logger.info("===================校验供应商========================"+data.supplier)

            throw '第'+(data._row_num+1)+'行'+ $.getProject().getMessageSourceAccessor().getMessage("response.pack_information.supplier_empty", args, "默认内容");
        }else{
            event.data.data.supplier_id=supplerList.get(0).id;//供应商
            event.data.data.supplier = supplerList.get(0).name;
            event.data.data.supplier_code = supplerList.get(0).code;
        }
    }
    //如果非srm接口数据,即导入的数据
     if(data.data_source!="SRM"){
        //需要替换托盘信息
         var palletNumberNo = $.businessNumberService.generateByCode("palletNumberNo"); //获取业务编号
         event.data.data.pallet_number=palletNumberNo;
         //计算体积、毛重/按件(kg)
        if(data.length<0){//长
            var args =[data.length];
            throw '第'+(data._row_num+1)+'行'+ $.getProject().getMessageSourceAccessor().getMessage("response.pack_information.length", args, "默认内容");
        }else if(data.width<0){//宽
            var args =[data.width];
            throw '第'+(data._row_num+1)+'行'+ $.getProject().getMessageSourceAccessor().getMessage("response.pack_information.width", args, "默认内容");
        }else if(data.height<0){//高
            var args =[data.height];
            throw '第'+(data._row_num+1)+'行'+ $.getProject().getMessageSourceAccessor().getMessage("response.pack_information.height", args, "默认内容");
        }
        var volume = (data.length/1000) * (data.width/1000) *(data.height/1000);
        event.data.data.volume_per_pallet=volume;//体积
     }
     event.data.data.qty=1;
     event.data.data.specification=data.length+"*"+data.width+"*"+data.height;//规格
    logger.info("===================插入前事件完成========================")

}


//修改事件判断是否可以修改
eventHandlers.tm_pack_information_update_before = function ($, event) {
    var data = event.data.data;
 //查询物料基础数据是否已经生成发货通知
 var packCount = $.queryService.select("tm_pack_information").eq("pallet_number",data.pallet_number)
                                                    .eq("order_type",data.order_type).eq("is_already","已绑定").count();
 logger.info("222===="+packCount);
    if(packCount>0){
    var args =[data.pallet_number];
        throw $.getProject().getMessageSourceAccessor().getMessage("response.pack_information.pallert_adready_empty", args, "默认内容");
    }
    //判断提货地址
    var orgLocation = $.queryService.select("md_location").eq("description",data.source_destination).findAll("id","name");
    if(orgLocation.size()==0){
        var args =[data.source_destination];
       throw $.getProject().getMessageSourceAccessor().getMessage("response.pack_information.source_location_name_empty", args, "默认内容");
    }else{
        event.data.data.source_location_id=orgLocation.get(0).id;
        event.data.data.source_location_name=orgLocation.get(0).name;
    }
     //车型箱型 md_equipment
     if(data.equipment!=null && data.equipment!=""){
        var boxCar = $.queryService.select("md_equipment").eq("code",data.equipment).findAll("id");
        if(boxCar.size()==0){
            var args =[data.equipment];
            throw $.getProject().getMessageSourceAccessor().getMessage("response.pack_information.boxCar_empty", args, "默认内容");
        }else{
            event.data.data.equipment_id=boxCar.get(0).id;//车型箱型
        }
    }
    //查询项目是否存在
    if(data.project_code!=null && data.project_code!=""){
        var project = $.queryService.select("md_project").eq("project_code",data.project_code).findAll("description");
        if(project.size()==0){
            var args =[data.project_code];
            throw $.getProject().getMessageSourceAccessor().getMessage("response.pack_information.project_empty", args, "默认内容");

        }else{
            event.data.data.project_name=project.get(0).description;//项目说明就是名称
        }
    }
    //供应商效验
    if(data.supplier!=null && data.supplier!=""){
        var supplerList;
        var selects = $.queryService.select("md_supplier_query")
         if(data.data_source =="SRM"){
            supplerList = selects.eq("code",data.supplier).findAll("id","name","code");
         }else{
            supplerList = selects.eq("name",data.supplier).findAll("id","name","code");
         }
        if(supplerList.size()==0){
            var args =[data.supplier];
            throw $.getProject().getMessageSourceAccessor().getMessage("response.pack_information.supplier_empty", args, "默认内容");
        }else{
            event.data.data.supplier_id=supplerList.get(0).id;//供应商
            event.data.data.supplier = supplerList.get(0).name;
            event.data.data.supplier_code = supplerList.get(0).code;
        }
    }
    //如果非srm接口数据,即导入的数据
    if(data.data_source!="SRM"){
         //计算体积、毛重/按件(kg)
        if(data.length<0){//长
            var args =[data.length];
            throw $.getProject().getMessageSourceAccessor().getMessage("response.pack_information.length", args, "默认内容");
        }else if(data.width<0){//宽
            var args =[data.width];
            throw $.getProject().getMessageSourceAccessor().getMessage("response.pack_information.width", args, "默认内容");
        }else if(data.height<0){//高
            var args =[data.height];
            throw $.getProject().getMessageSourceAccessor().getMessage("response.pack_information.height", args, "默认内容");
        }
        var volume = (data.length/1000) * (data.width/1000) *(data.height/1000);
        event.data.data.volume_per_pallet=volume;//体积
     }
     event.data.data.qty=1;
     event.data.data.specification=data.length+"*"+data.width+"*"+data.height;//规格
}

/**
* 新增SRM装箱资料明细表
* 描述: 1、装箱资料新增时效验物料
* @param $
* @auth hss 20241120
*/
eventHandlers.tm_pack_information_line_before = function ($, event) {
    logger.info("===================开始执行》插入装箱明细前效验========================")
    var data = event.data.data;
    // //查询物料是否存在，
    // var product = $.queryService.select("md_product").eq("code",data.product_name).count();
    // if(product==0){
    //     var args =[data.product_name];
    //     throw $.getProject().getMessageSourceAccessor().getMessage("response.pack_information.product_empty", args, "默认内容");
    // }
    //生成明细行id
    var paclList=$.queryService.select("tm_pack_information").eq("id", data.pack_information_id).find();
    var lineNo= paclList.pallet_number;
    logger.info("lineNo======="+lineNo)
    var markList=$.queryService.select("tm_pack_information_line").llike("line_id", lineNo+"-").orderBy("line_id", "DESC").findAll("line_id");
    if (markList.length > 0) {
        var markDate = markList[0].line_id.toString().split('-');
        var markIndex = parseInt(markDate[markDate.length-1]) + 1;
            rateMarkId = lineNo+'-' + common.PrefixInteger(markIndex,5);
        event.data.data.line_id=rateMarkId;
    }else {
        event.data.data.line_id=lineNo+"-00001";
    }
    //净重=单支重量×数量
    event.data.data.net_weight=data.weight_per*data.qty
    if(event.data.data.net_weight<0.01){
        event.data.data.net_weight=0.01
    }
}
